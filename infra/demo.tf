# Optional idle resources for the live demo (var.demo_waste = true).
# They give the scanner real waste to find. Set demo_waste = false after grading.

data "aws_ami" "al2023" {
  count       = var.demo_waste ? 1 : 0
  most_recent = true
  owners      = ["amazon"]
  filter {
    name   = "name"
    values = ["al2023-ami-2023*-x86_64"]
  }
}

data "aws_availability_zones" "available" {
  state = "available"
}

resource "aws_instance" "demo_stopped" {
  count         = var.demo_waste ? 1 : 0
  ami           = data.aws_ami.al2023[0].id
  instance_type = "t3.micro"

  root_block_device {
    volume_size = 8
    volume_type = "gp3"
    encrypted   = true
  }

  metadata_options {
    http_tokens = "required"
  }

  tags = { Name = "${local.name}-demo-forgotten-server" }
}

resource "aws_ec2_instance_state" "demo_stopped" {
  count       = var.demo_waste ? 1 : 0
  instance_id = aws_instance.demo_stopped[0].id
  state       = "stopped"
}

resource "aws_ebs_volume" "demo_unattached" {
  count             = var.demo_waste ? 1 : 0
  availability_zone = data.aws_availability_zones.available.names[0]
  size              = 1
  type              = "gp3"
  encrypted         = true
  tags              = { Name = "${local.name}-demo-orphan-volume" }
}

resource "aws_eip" "demo_unused" {
  count  = var.demo_waste ? 1 : 0
  domain = "vpc"
  tags   = { Name = "${local.name}-demo-unused-ip" }
}
